import numpy as np, json, cv2
exec(open('trace.py').read().split("if __name__ == '__main__':")[0].replace("HERE = os.path.dirname(os.path.abspath(__file__))","HERE='.'"))
mot=json.load(open('../project/src/data/motion.json'))['logo']['frames']
stack=[]
for f in [694,698,701,705,709,713,717,720]:
    s,tx,ty,rot=mot[str(f)]
    im=load(f)
    M=np.float32([[s*np.cos(rot),-s*np.sin(rot),tx],[s*np.sin(rot),s*np.cos(rot),ty]])
    Mi=cv2.invertAffineTransform(M)
    stack.append(cv2.warpAffine(im,Mi,(1920,1080),flags=cv2.INTER_CUBIC))
med=np.median(np.stack(stack),axis=0).astype(np.float32)
Image.fromarray(np.clip(med,0,255).astype(np.uint8)).save('crops/logo_median.png')
L=med@np.array([0.2126,0.7152,0.0722],np.float32)
a=np.clip((L-118)/24+0.5,0,1)*np.clip((med[...,0]-med[...,2]-14)/12+0.5,0,1)
def clean(a, roi, min_area, hole):
    m=np.zeros_like(a); x0,y0,x1,y1=roi; m[y0:y1,x0:x1]=a[y0:y1,x0:x1]
    b=(m>0.5).astype(np.uint8)
    n,lab,st,_=cv2.connectedComponentsWithStats(b,8)
    for i in range(1,n):
        if st[i][4]<min_area: m[lab==i]=0
    inv=(m<=0.5).astype(np.uint8)
    n2,lab2,st2,_=cv2.connectedComponentsWithStats(inv,4)
    for i in range(1,n2):
        if st2[i][4]<hole: m[lab2==i]=1
    return m
bk=(788,396,938,478)
big=clean(a,(655,300,1275,780),220,70)
big[bk[1]:bk[3],bk[0]:bk[2]]=0
dm=np.zeros_like(big); cv2.ellipse(dm,(1240,649),(32,28),0,0,360,1.0,-1); big=np.maximum(big,dm)
save('logo', trace(big,(655,300,625,480),up=4,blur=1.1,eps=1.6,min_area=60,corner_deg=40), 701)
small=clean(np.clip((L-140)/28+0.5,0,1),bk,8,4)
save('logo_bk', trace(small,(786,394,156,86),up=8,blur=0.55,eps=1.5,min_area=2,corner_deg=38), 701)
preview(['logo','logo_bk'],'crops/tr_logo.png',bg=(25,20,15))
