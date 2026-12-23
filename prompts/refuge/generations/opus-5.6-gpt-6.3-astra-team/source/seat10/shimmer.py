"""Inspect native B frames without a video encode. Build unscaled ordered crop sheets.
Measure single-frame peaks after motion registration, excluding disocclusions and the wipe.
"""
import json,sys,os,argparse
from pathlib import Path
sys.dont_write_bytecode=True
from composite import Data,frame_path,load_frame,save_rgb,cv2,np
from launch import valid
cv2.setNumThreads(2)
def luma(rgb):return cv2.cvtColor(rgb,cv2.COLOR_RGB2GRAY)
def sheet(images,frames,cols,out):
    h,w=images[0].shape[:2]
    arr=np.full(((h+22)*((len(images)+cols-1)//cols),cols*w,3),[13,19,28],dtype='uint8')
    for i,(f,img) in enumerate(zip(frames,images)):
        x=(i%cols)*w;y=i//cols*(h+22)
        arr[y+22:y+h+22,x:x+w]=img
        cv2.putText(arr,'f%d'%f,(x+8,y+16),cv2.FONT_HERSHEY_SIMPLEX,.46,(219,228,238),1,cv2.LINE_AA)
    save_rgb(out,arr)
def register(cur,other):
    h,w=cur.shape
    gy,gx=np.mgrid[0:h,0:w].astype('float32')
    a=cv2.GaussianBlur(cur,(0,0),.7)
    b=cv2.GaussianBlur(other,(0,0),.7)
    flow=lambda u,v:cv2.calcOpticalFlowFarneback(u,v,None,.5,4,21,4,5,1.1,0)
    ab=flow(a,b);ba=flow(b,a)
    x=gx+ab[:,:,0];y=gy+ab[:,:,1]
    remap=lambda img:cv2.remap(img,x,y,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT_101)
    stable=(x>5)&(x<w-6)&(y>5)&(y<h-6)&(np.linalg.norm(ab+remap(ba),axis=2)<1.25)
    return remap(other.astype('float32')),stable
def analyze(frames,imgs,box,mask_right=None):
    x0,y0,x1,y1=box
    seq=[luma(i[y0:y1,x0:x1]) for i in imgs]
    rows=[]
    for i in range(1,len(seq)-1):
        prev,ok0=register(seq[i],seq[i-1])
        nxt,ok1=register(seq[i],seq[i+1])
        center=seq[i].astype('float32')
        ok=ok0&ok1
        if mask_right is not None:
            # Avoid the moving line, the glow, and newly exposed slivers of beauty.
            ok[:,max(0,min(mask_right[i-1:i+2])-x0-23):]=False
        amp=np.maximum(np.minimum(center-prev,center-nxt),np.minimum(prev-center,nxt-center))
        impulse=np.maximum(0,amp)
        lo=cv2.GaussianBlur(center-(prev+nxt)*.5,(0,0),3.0)
        peak=(impulse>24)&ok
        clusters=cv2.boxFilter(peak.astype('float32'),-1,(5,5),normalize=False)
        isolated=peak&(clusters<3.)
        rows.append(dict(f=frames[i],coverage=round(float(ok.mean()),4),mean_luma=round(float(center[ok].mean()),3),
                         flash_p99=round(float(np.percentile(impulse[ok],99)),2),flashes_over24_pct=round(100.*float(peak.sum()/ok.sum()),4),
                         isolated_over24_pct=round(100.*float(isolated.sum()/ok.sum()),4),
                         smoothed_rms=round(float(np.sqrt((lo[ok]**2).mean())),3)))
    return dict(box=box,frames=rows)
def inspect(which,lock='wide'):
    model=Data(lock)
    dst=model.d/'inspect'
    dst.mkdir(exist_ok=True)
    wire=which=='grass'
    frames=list(range(333,342) if wire else range(391,398))
    beauties=[];wires=[];finals=[];line=[]
    for f in frames:
        b=frame_path('beauty',f)
        w=frame_path('wire',f)
        if not valid(b,(1920,1080)) or (wire and not valid(w,(1920,1080))):raise FileNotFoundError('Waiting for native f%d'%f)
        beauty=load_frame(b)
        beauties.append(beauty)
        if wire:
            wires.append(load_frame(w))
            line.append(round(model.wipe[f-1]*1920))
            finals.append(model.composite(f,beauty,wires[-1]))
        else:finals.append(beauty)
    thumb=[cv2.resize(im,(460,259),interpolation=cv2.INTER_AREA) for im in finals]
    sheet(thumb,frames,3,dst/(which+'_views.jpg'))
    if wire:
        crops=[im[836:1080,634:1194] for im in finals]
        sheet(crops,frames,3,dst/'grass.png')
        metrics={'wipe_x':line,'visible_wire':analyze(frames,wires,(660,917,1040,1075),line),
                 'right_of_wipe':analyze(frames,beauties,(1060,917,1380,1075))}
    else:
        crops=[np.hstack([im[91:421,45:440],im[62:392,1490:1885]]) for im in finals]
        sheet(crops,frames,2,dst/'leaves.png')
        metrics={'sunlit_left':analyze(frames,beauties,(55,90,462,470)),
                 'sunlit_right':analyze(frames,beauties,(1430,55,1850,435))}
    report=dst/(which+'.json')
    report.write_text(json.dumps(metrics,indent=1))
    for key,v in metrics.items():
        if key=='wipe_x':continue
        print(key,'motion registered, 8-bit luma. Per-frame p99 single-frame peaks, isolated >24 % and low-pass RMS')
        print([(r['f'],r['flash_p99'],r['isolated_over24_pct'],r['smoothed_rms']) for r in v['frames']])
    print('Crops',dst/(which+'.png'))
if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('which',choices=['grass','leaves'])
    parser.add_argument('--lock',default='wide')
    opt=parser.parse_args()
    inspect(opt.which,opt.lock)
