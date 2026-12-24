"""joins.py SID FRAMES JOINS : new against safe frames, same plain grade (no patches). JOINS = last-old/first-new pairs like 7/8,43/44. Also SID frame lists while rendering (only finished frames). Sheet tmp/v/SID_joins.jpg"""
import sys,os,subprocess,cv2,numpy as np
sys.path.insert(0,'render'); import farm as F
s,spec,J=sys.argv[1:4]; new=[f for f in F.frames_of(spec,999) if os.path.exists(f'render/frames/{s}/{f:04d}.exr')]; J=[tuple(map(int,j.split('/'))) for j in J.split(',')]
need=sorted({g for j in J for g in (j[0]-1,j[0],j[1],j[1]+1) if g>0 and os.path.exists(f'render/frames/{s}/{g:04d}.exr')}|set(new)); T='tmp/v/j'; os.makedirs(T,exist_ok=True); I=[];O=[];N=[]
for f in need:
    for k,d in (('o',f'render/safe/exr_{s}'),('n',f'render/frames/{s}')):
        i,o=f'{d}/{f:04d}.exr',f'{T}/{s}_{f:04d}{k}.png'; m=os.path.getmtime
        if os.path.exists(o) and m(o)>max(m('post/grade.json'),m('post/grade.py')) and (k=='o' or m(o)>m(i)+1): continue      # still valid (safe copies never change)
        I.append(i); O.append(o); N.append(str(f))
print('graded now',len(N)); N and subprocess.run([sys.executable,'post/grade.py','--shot',s,'--frames',','.join(N),'--in',*I,'--out',*O],check=True,capture_output=True)
g=lambda f,k: cv2.imread(f'{T}/{s}_{f:04d}{k}.png').astype(np.int16)
print('frame: brightness old>new, changed area %, box of the change')
for f in new:
    a,b=g(f,'o'),g(f,'n'); m=cv2.blur((np.abs(a-b).max(2)>24).astype(np.float32),(15,15))>.3; y,x=np.where(m)
    print(f' f{f}: {a.mean():.2f}>{b.mean():.2f}  {100*m.mean():.2f}%',(int(x.min()),int(y.min()),int(x.max()),int(y.max())) if len(x) else '','BLACK' if b.mean()<3 else '')
R=[]
for a,b in J:
    if not all(f in need for f in (a,b)): print('join',a,b,'not complete yet'); continue
    st=lambda k: np.abs(g(a,k)-g(b,k)).mean(); print(f'join f{a}/f{b}: change between the two frames, old film {st("o"):.2f}, now {st("n"):.2f}; brightness old {g(a,"o").mean():.2f}>{g(b,"o").mean():.2f}, now {g(a,"n").mean():.2f}>{g(b,"n").mean():.2f}')
    for k in 'on': R.append(np.hstack([cv2.resize(cv2.putText(g(f,k).astype(np.uint8).copy(),f'{f} '+('old' if k=='o' else 'NOW'),(20,60),0,2,(0,255,255),4),(800,450),interpolation=cv2.INTER_AREA) for f in (a,b)]))
if R: cv2.imwrite(f'tmp/v/{s}_joins.jpg',np.vstack(R),[1,93])
