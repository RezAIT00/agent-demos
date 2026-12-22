"""Cut single floor boards out of scanned oak, drop the seams, even out their colour, pack into one 4096 atlas. Writes boards.json with the strips."""
import numpy as np, cv2, json
import cv2, os
def save(p, a): q = p + ".part.png"; assert cv2.imwrite(q, a), p; os.replace(q, p)      # never leave a half-written file for a running render
PX=.5                                   # mm per pixel in the atlas
W=int(86/PX); S=4096
src={'wood_floor':(1700,0),'laminate_floor_03':(2080,0),'oak_wood_planks':(1200,1),'oak_veneer_01':(1830,0)}
strips=[]
def load(n,h):
    mm,rot=src[n]; im=cv2.imread(f'assets/ph/{n}/{n}_Diffuse_4k.jpg').astype(np.float32)/255
    if rot: im=cv2.rotate(im,cv2.ROTATE_90_CLOCKWISE)
    k=int(round(mm/PX)); return cv2.resize(im,(k,k),interpolation=cv2.INTER_AREA if k<4096 else cv2.INTER_CUBIC)
def seams(im,axis,thr,mind):
    g=cv2.cvtColor(im,cv2.COLOR_BGR2GRAY); p=g.mean(axis); d=p-cv2.GaussianBlur(p.reshape(1,-1),(0,0),6).ravel(); idx=[]
    for i in np.argsort(d):
        if d[i]>-thr: break
        if all(abs(i-j)>mind for j in idx): idx.append(int(i))
    return sorted(idx)
for n in ('wood_floor','laminate_floor_03','oak_wood_planks'):
    im=load(n,0); xs=[0]+[s for s in seams(im,0,.012 if n!='oak_wood_planks' else .008,80)]+[im.shape[1]]; print(n,im.shape,'cols',xs)
    for a,b in zip(xs[:-1],xs[1:]):
        w=b-a-14
        if w<W*.86: continue
        k=max(1,int((w+20)//W)); col=im[:,a+7:b-7]; ys=[0]+(seams(col,1,.03,200) if n!='oak_wood_planks' else [])+[im.shape[0]]
        for ya,yb in zip(ys[:-1],ys[1:]):
            if yb-ya<700: continue
            for j in range(k):
                x0=int(round(j*(w-W)/(k-1))) if k>1 else max(0,(w-W)//2); st=col[ya+8:yb-8,x0:x0+W]
                if st.shape[1]<W: st=cv2.resize(st,(W,st.shape[0]),interpolation=cv2.INTER_CUBIC)
                strips.append((n,st))
im=load('oak_veneer_01',0)
for j in (3,8,12,17): strips.append(('oak_veneer_01',im[20:-20,j*W+20:(j+1)*W+20]))
rng=np.random.default_rng(3); rng.shuffle(strips); strips.sort(key=lambda s:-len(s[1]))
dif=np.zeros((S,S,3),np.float32); hgt=np.full((S,S),.5,np.float32); used=[]; x=y=0; rowh=0
T=np.array([101,128,155],np.float32)/255  # target mean, BGR sRGB: ambered oak
free=[0]*(S//(W+2))                      # columns, filled top down
for n,st in strips:
    c=int(np.argmin(free)); H=st.shape[0]
    if free[c]+H+4>S:
        H=S-free[c]-4
        if H<800: continue
        st=st[:H]
    lo=cv2.GaussianBlur(st,(0,0),60); mean=st.reshape(-1,3).mean(0); flat=st-lo*.65-mean*.35     # keep some of the slow variation
    g=flat.mean(2); sd=g.std(); con=np.clip(.036/sd,.6,1.6); q=flat*con
    rat=np.clip(1+g*con/mean.mean()*.95,.25,1.8)[...,None]; chroma=(q-q.mean(2,keepdims=True))/mean.mean()*.7; out=T*rat**np.array([1.22,1.03,.84],np.float32)*(1+chroma); 
    grey=g*con; fine=grey-cv2.GaussianBlur(grey,(0,0),5); hh=.5+np.clip(grey*1.6+fine*2.6,-.5,.5)
    x0=c*(W+2); y0=free[c]+2
    dif[y0-2:y0+H+2,x0:x0+W+2]=cv2.copyMakeBorder(out,2,2,0,2,cv2.BORDER_REPLICATE); hgt[y0:y0+H,x0:x0+W]=hh; free[c]+=H+4
    used.append(dict(u=x0/S,v=1-(y0+H)/S,w=W/S,h=H/S,len=H*PX/1000,src=n))
save('assets/SHELL/boards_col.png',(dif.clip(0,1)*255).astype(np.uint8)); save('assets/SHELL/boards_hgt.png',(hgt.clip(0,1)*255).astype(np.uint8))
json.dump(dict(m_per_uv=S*PX/1000,strips=used),open('assets/SHELL/boards.json','w')); print(len(used),'strips',sum(u['len'] for u in used),'m')
cv2.imwrite('work/SHELL/tmp/atlas.jpg',cv2.resize((dif.clip(0,1)*255).astype(np.uint8),(1400,1400),interpolation=cv2.INTER_AREA))
