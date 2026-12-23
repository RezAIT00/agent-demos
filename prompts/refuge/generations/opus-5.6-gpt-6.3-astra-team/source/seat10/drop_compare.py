"""Side-by-side droplet crops from unscaled render PNGs. Left 64, right 256."""
import sys,json
sys.dont_write_bytecode=True
from shimmer import *
from launch import HERE,ROOT
d=HERE/'out'/'drops256'
def source(f,new):
    old=ROOT/'frames'/'_old_A2'/'beauty'/f'{f:04}.png'
    path=(d/'beauty'/f'{f:04}.png') if new else old if old.exists() else frame_path('beauty',f)
    return load_frame(path)
def assess(fs,x0,x1,y0,y1,name):
    rows=[];record=[]
    for f in fs:
        a,b=(source(f,n)[y0:y1,x0:x1] for n in (False,True))
        crop=[a,b];rows.extend(crop)
        mask=cv2.GaussianBlur(luma(b),(0,0),3)>24
        def stats(img):
            y=luma(img).astype('float32')
            diff=np.abs(y-cv2.medianBlur(y,3))
            hp=np.abs(y-cv2.GaussianBlur(y,(0,0),1))
            return dict(luma=round(float(y[mask].mean()),3),high=round(float(np.sqrt((hp[mask]**2).mean())),3),isolated=int(((diff>12)&mask).sum()),area=int(mask.sum()))
        record.append(dict(f=f,old=stats(a),new=stats(b)))
    sheet(rows,[f for f in fs for _ in range(2)],2,d/(name+'.png'))
    print(name,record)
    (d/(name+'.json')).write_text(json.dumps(record,indent=1))
if __name__=='__main__':
    assess([42,46],1200,1830,0,568,'droplets')
    assess([42,46],776,1120,70,532,'hose')
