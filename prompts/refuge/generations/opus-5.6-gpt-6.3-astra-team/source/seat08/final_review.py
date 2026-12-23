"""Read only the MP4 and frozen shot metadata, write review data in this directory."""
import os,sys,csv,json
os.environ['OPENBLAS_NUM_THREADS']='1'
os.environ['OMP_NUM_THREADS']='1'
from pathlib import Path
import cv2 as c
import av,numpy as np
c.setNumThreads(2)
BASE=Path(__file__).resolve().parent
OUT=BASE.parent/'seat10'/'out'
ISFULL='--full' in sys.argv
source=BASE.parent/'final'/'refuge.mp4' if ISFULL else OUT/'refuge_ab.mp4'
save=BASE/'tests'/('end' if ISFULL else 'ab')
save.mkdir(exist_ok=True,parents=True)
def read(path): return json.loads(path.read_text(encoding='utf-8-sig'))
wipes=read(OUT/'wide'/'scene.json')['wipe']
def write_img(name,a):
    c.imwrite(str(save/(name+'.jpg')),a,[c.IMWRITE_JPEG_QUALITY,96])
def grid(seq,name,frames,cols,w,rect=None):
    patches=[]
    for f in frames:
        image=seq[f]
        if rect is not None:
            x,y,w0,h0=rect
            image=image[y:y+h0,x:x+w0]
        h=round(image.shape[0]*w/image.shape[1])
        patches.append(c.resize(image,(w,h),interpolation=c.INTER_AREA if w<=image.shape[1] else c.INTER_CUBIC))
    out=np.zeros((((len(frames)-1)//cols+1)*(h+18),cols*(w+1),3),np.uint8)
    for i,(a,f) in enumerate(zip(patches,frames)):
        x,y=i%cols*(w+1),i//cols*(h+18)
        out[y+18:y+18+h,x:x+w]=a
        c.putText(out,f'f{f}   {(f-1)/24:.3f}s',(x+5,y+14),c.FONT_HERSHEY_SIMPLEX,.43,(245,245,245),1,c.LINE_AA)
    write_img(name,out)
def extract():
    imgs={};text={};action={};details={};stats=[];prev=None
    with av.open(str(source)) as clip:
        v=clip.streams.video[0];v.thread_count=3
        import hashlib
        seen=set()
        for frame in clip.decode(v):
            time=float(frame.pts*frame.time_base)
            f=round(time*24)+1
            assert f==len(imgs)+1
            raw=np.ascontiguousarray(np.frombuffer(frame.planes[0],np.uint8).reshape(1080,-1)[:,:1920])
            seen.add(hashlib.blake2b(raw,digest_size=16).digest())
            if f==1: print('First Y',raw.mean(),raw.std(),np.percentile(raw,[.5,50,99.5]))
            assert abs(time-(f-1)/24)<.00001
            im=frame.to_ndarray(format='bgr24')
            if 55<=f<=110 or 281<=f<=340: text[f]=im[920:1010,70:700].copy()
            if 512<=f<=595:text[f]=im[774:864,70:700].copy()
            if 18<=f<=51:action[f]=im[:,490:1450].copy()
            if 486<=f<=509: details[f]=im[:,:1270].copy()
            if ISFULL and 520<=f<=590:details[f]=im[842:1030,166:716].copy()
            small=c.resize(im,(960,540),interpolation=c.INTER_AREA)
            imgs[f]=small
            y=c.cvtColor(im,c.COLOR_BGR2GRAY)
            reel=c.cvtColor(small,c.COLOR_BGR2GRAY)
            col=np.mean(y[::5],0)
            line=int(np.argmax(col))
            peak=col[line]
            expected=wipes[f-1]*1920
            if 0<expected<1920:
                p=int(round(expected))
                if abs(line+.5-expected)>2: print('CHECK LINE',f,round(expected,1),line)
            d=c.absdiff(reel,prev) if prev is not None else reel*0
            stats.append([f,time,reel.mean(),reel.std(),d.mean(),(d>50).mean(),line+.5,peak,expected])
            prev=reel
    print('Distinct decoded luma',len(seen))
    print('Frame count',len(imgs),'range',min(imgs),max(imgs),'contiguous',list(imgs)==list(range(min(imgs),max(imgs)+1)),flush=True)
    with (save/'picture.csv').open('w',newline='') as fp:
        cw=csv.writer(fp);cw.writerow(['f','seconds','avg','std','delta','pct50','line','brightness','expected']);cw.writerows(stats)
    data=np.array(stats)
    for a,b in [(1,22),(23,54),(56,108),(109,153),(154,191),(192,260),(261,288),(289,317),(318,366),(367,396),(397,435),(436,486),(487,509),(510,538),(539,555),(556,590),(591,632),(633,678),(679,693),(694,720)]:
        subset=data[(data[:,0]>=max(2,a))&(data[:,0]<=b)]
        if len(subset):
            d=subset[:,4];means=np.abs(np.diff(subset[:,2]))
            print('range',a,b,'min/med/max diff',np.round([d.min(),np.median(d),d.max()],3), 'at',int(subset[d.argmin(),0]),int(subset[d.argmax(),0]),'mean jump',round(means.max(),2),'at',int(subset[means.argmax()+1,0]))
    for m,n,centre,caption in [(55,110,85,'hose'),(281,340,311,'path'),(512,595,545,'flinch')]:
        if centre not in text:continue
        med=np.median([c.cvtColor(text[f],c.COLOR_BGR2GRAY) for f in range(centre-4,centre+5)],axis=0)
        mask=(med>223).astype(np.uint8)
        outside=c.dilate(mask,np.ones((9,9),'uint8'))-c.dilate(mask,np.ones((3,3),'uint8'))
        res=[]
        for f in range(m,n+1):
            y=c.cvtColor(text[f],c.COLOR_BGR2GRAY)
            res.append([f,np.median(y[mask>0]),np.median(y[outside>0])])
        res=np.array(res)
        contrast=res[:,1]-res[:,2]
        high=np.median(contrast[abs(res[:,0]-centre)<5])
        print('Caption',caption,'contrast',high)
        for floor in (.1,.5,.8,.95,.99):
            use=res[contrast>=high*floor,0]
            print(floor, int(use.min()),int(use.max()),len(use),round(len(use)/24,3))
        np.savetxt(save/(caption+'.csv'),np.column_stack((res,contrast/high)),delimiter=',',header='frame,text_luma,near_luma,contrast_ratio',fmt='%.3f')
        grid(text,'caption_'+caption,list(range(m+6,m+19))+[centre]+list(range(n-17,n-3)),3,540)
    if not ISFULL:
        grid(imgs,'release',range(17,37),5,356)
        grid(action,'detach',range(19,27),4,368)
        grid(action,'impact',range(29,41),4,364)
        grid(imgs,'first',range(52,112,3),4,410)
        grid(imgs,'opening',range(1,60,3),4,410)
        grid(imgs,'pull',range(105,195,4),4,396)
        grid(imgs,'drift',range(191,262,4),4,406)
        grid(imgs,'second',range(260,368,5),4,406)
        grid(imgs,'growth',range(289,313),6,275,(470,0,432,510))
        grid(imgs,'hero',range(365,411,3),4,410)
        grid(imgs,'push',range(408,487,4),4,409)
        grid(imgs,'third',range(486,510),4,398)
        grid(details,'feet',range(498,510),3,535,(355,328,889,564))
        grid(imgs,'joins',[105,106,107,108,109,110,111,112,483,484,485,486,487,488,489,490],4,400)
    else:
        grid(imgs,'overview',list(range(1,720,24))+[714,720],5,287)
        grid(imgs,'wipe',list(range(56,70))+[78,91,94,95,96,97,98,99,100,101],4,372,(0,280,495,260))
        grid(imgs,'opening',range(486,510),4,365)
        grid(imgs,'arrival',range(504,558,3),4,390)
        grid(imgs,'burst',range(555,575),4,406)
        grid(imgs,'settle',range(575,615,2),4,406)
        grid(imgs,'tuft',range(612,632),4,399)
        grid(imgs,'pushes',range(632,673,2),4,396)
        grid(imgs,'lamp',range(681,721,2),4,399)
    return imgs
if __name__=='__main__':
    imgs=extract()
    print('Done')
