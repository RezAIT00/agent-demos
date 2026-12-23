"""Inspect the B repeat of A's last frame without overwriting any deliverable."""
import argparse,sys,json
from pathlib import Path
sys.dont_write_bytecode=True
from composite import Data,frame_path,load_frame,save_rgb,cv2,np,HERE
from launch import valid
def score(x,y):
    d=cv2.absdiff(x,y)
    p=d.max(axis=2)
    sm=cv2.absdiff(cv2.GaussianBlur(x,(0,0),3.),cv2.GaussianBlur(y,(0,0),3.))
    return dict(exact=not bool(p.any()),mae=float(d.mean()),p99=int(np.percentile(p,99)),max=int(p.max()),
                changed_over_8_pct=round(100.*float((p>8).mean()),4),smooth_mae=float(sm.mean()),
                smooth_max=int(sm.max()),smooth_over_8_pct=round(100.*float((sm.max(axis=2)>8).mean()),4))
def compare(a,b):
    A=Data(a);B=Data(b)
    out=B.d/'seam'
    end_a=load_frame(frame_path('beauty',108))
    start_b=load_frame(out/'beauty/0108.png')
    data={'A':a,'B':b,'control_wipe':[A.wipe[107],B.wipe[107]],'beauty_108':score(end_a,start_b)}
    if valid(frame_path('beauty',107),(1920,1080)):data['A_107_to_108']=score(load_frame(frame_path('beauty',107)),end_a)
    if valid(frame_path('beauty',109),(1920,1080)):
        first=load_frame(frame_path('beauty',109))
        data['B_108_to_109']=score(start_b,first)
        data['A_108_to_B_109']=score(end_a,first)
    if valid(out/'wire/0108.png',(1920,1080)):
        a_wire=load_frame(frame_path('wire',108))
        b_wire=load_frame(out/'wire/0108.png')
        end_a=A.composite(108,end_a,a_wire)
        start_b=B.composite(108,start_b,b_wire)
        data['composite_108']=score(end_a,start_b)
    diff=cv2.absdiff(end_a,start_b)
    boost=np.minimum(diff.astype('uint16')*12,255).astype('uint8')
    save_rgb(out/'difference_x12.png',boost)
    save_rgb(out/'comparison.png',np.hstack([cv2.resize(i,(640,360),interpolation=cv2.INTER_AREA) for i in [end_a,start_b,boost]]))
    print(json.dumps(data,indent=2))
    (out/'metrics.json').write_text(json.dumps(data,indent=1))
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--a',default='macroA2')
    p.add_argument('--b',default='wide')
    o=p.parse_args()
    compare(o.a,o.b)
