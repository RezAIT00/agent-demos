"""CPU frame extracts for the REFUGE v1 motion review. Paths relative to seat 08."""
from pathlib import Path
import cv2 as c
import numpy as np
import av, json
c.setNumThreads(2)
here=Path(__file__).resolve().parent
root=here.parent
reports=here/'tests'/'review'
reports.mkdir(exist_ok=True,parents=True)
src=root/'final'/'refuge_v1.mp4'
records=json.loads((root/'seat10'/'out'/'refuge_v1_frames.json').read_text())
cam=json.loads((root/'seat10'/'out'/'v1'/'camera.json').read_text())
live=json.loads((root/'seat01'/'out'/'camera.json').read_text())
def extract():
    seq={}
    diff=[]
    with av.open(str(src)) as clip:
        v=clip.streams.video[0]
        v.thread_count=3
        for frame in clip.decode(v):
            f=round(frame.pts*frame.time_base*24)+1
            if f<175: continue
            if f>490: break
            a=frame.to_ndarray(format='bgr24')
            a=c.resize(a,(960,540),interpolation=c.INTER_AREA)
            if records[f-1]['source']==f:
                seq[f]=a
            else:
                diff.append(c.absdiff(a,seq[f-1]).mean())
    assert len(seq)==158
    print('Extracted',len(seq), 'source frames. Largest decoded repeat MAE',round(max(diff),3))
    return seq
def sheet(seq,name,frames,cols,roi=(0,0,960,540),ratio=.5):
    x,y,w,h=roi
    a,b=int(w*ratio),int(h*ratio)
    out=np.zeros((((len(frames)+cols-1)//cols)*(b+18),cols*(a+1),3),np.uint8)
    for i,f in enumerate(frames):
        im=seq[f][y:y+h,x:x+w]
        j,k=(i//cols)*(b+18),(i%cols)*(a+1)
        out[j+18:j+18+b,k:k+a]=c.resize(im,(a,b),interpolation=c.INTER_AREA)
        c.putText(out,f'f{f}',(k+4,j+14),c.FONT_HERSHEY_SIMPLEX,.49,(245,245,245),1,c.LINE_AA)
    c.imwrite(str(reports/(name+'.jpg')),out,[c.IMWRITE_JPEG_QUALITY,96])
if __name__=='__main__':
    s=extract()
    sheet(s,'growth',range(287,319,2),4)
    sheet(s,'sky',range(189,261,4),3,(0,0,960,130),.64)
    sheet(s,'forest',range(317,397,4),4)
    sheet(s,'push_a',range(397,445,2),4,ratio=.42)
    sheet(s,'push_b',range(445,489,2),4,ratio=.42)
    sheet(s,'growth_right',range(287,319,2),4,(450,0,510,450),.88)
    sheet(s,'growth_left',range(287,319,2),4,(0,0,280,540),.75)
    sheet(s,'growth_base',range(287,319,2),2,(0,395,960,145),.90)
    sheet(s,'grass',range(367,399,2),4,(0,356,282,184),1.4)
    sheet(s,'corner',range(373,413,2),4,(616,316,344,224),1.)
    sheet(s,'leaves',range(365,397,2),4,(465,0,450,220),1.)
    for f in (191,215,235,259,289,301,307,309,317,335,367,379,395,399,413,427,443,459,485):
        c.imwrite(str(reports/(str(f)+'.png')),s[f])
