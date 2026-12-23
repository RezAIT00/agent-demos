"""Evaluate type contrast on native composites or on the decoded final cut. No encoding."""
import sys,os,json
from pathlib import Path
sys.dont_write_bytecode=True
from shimmer import sheet,luma
from composite import *
from launch import ROOT
groups=[(55,110,85,920,'hose'),(281,340,311,920,'path'),(512,595,545,774,'flinch')]
cut=HERE/'out'/'candidate' if '--candidate' in sys.argv else ROOT/'final'
dst=(cut if '--candidate' in sys.argv else HERE/'out')/'type'
if '--birds2' in sys.argv:
    cut=HERE/'out'
    dst=cut/'birds2'/'type'
dst.mkdir(exist_ok=True)
def analyze(imgs,name):
    record={}
    legible=[]
    for first,last,centre,y,label in groups:
        frames=list(range(first,last+1))
        tape=np.asarray([luma(imgs[i]) for i in frames])
        static=np.median(tape[centre-4-first:centre+5-first],axis=0)
        letters=np.uint8(static>223)
        rim=cv2.dilate(letters,np.ones((9,9),'uint8'))>cv2.dilate(letters,np.ones((3,3),'uint8'))
        q=np.median(tape[:,letters>0],axis=1)-np.median(tape[:,rim],axis=1)
        q/=np.median(q[centre-first-4:centre-first+5])
        res={}
        for threshold in (.5,.8,.95):
            above=np.where(q>=threshold)[0]+first
            res[str(threshold)]=[int(above.min()),int(above.max()),len(above),round(len(above)/24,3)]
        print(name,label,'50/80/95 per cent',res,flush=True)
        record[label]=dict(res=res,ratio=dict(zip(frames,np.round(q,3).tolist())))
        legible.append(imgs[centre])
    sheet(legible,[85,311,545],1,dst/(name+'_spelling.png'))
    frames=[60,61,62,64,66,68,94,95,96,97,98,99,547,548,549,550,551,552]
    sheet([imgs[f] for f in frames],frames,2,dst/(name+'_contrast.png'))
    (dst/(name+'.json')).write_text(json.dumps(record,indent=1))
    return record
def ranges(images,f,bgr=False):
    for a,b,c,y,t in groups:
        if a<=f<=b:
            return images[y:y+90,70:700,::-1 if bgr else 1].copy()
def test():
    imgs={}
    for lock,(first,last,centre,y,label) in zip(('macroA2','wide','birds'),groups):
        m=Data(lock)
        for f in range(first,last+1):
            w=m.wipe[f-1]
            b=load_frame(frame_path('beauty',f)) if w<.999999 else None
            line=load_frame(frame_path('wire',f)) if w>.000001 else None
            img=m.composite(f,b,line)
            imgs[f]=ranges(img,f)
    analyze(imgs,'proof')
def final():
    imgs={}
    rows=[(60,84),(85,108),(486,509),(510,533),(534,555),(556,579),(580,590),(684,707),(708,720)]
    tiles={};crops={}
    cap=cv2.VideoCapture(str(cut/('refuge_v2.mp4' if '--birds2' in sys.argv else 'refuge.mp4')),cv2.CAP_FFMPEG,[cv2.CAP_PROP_N_THREADS,3])
    for f in range(1,721):
        ok,im=cap.read()
        assert ok,f
        a=ranges(im,f,True)
        if a is not None:imgs[f]=a
        if f in (85,311,545):save_rgb(dst/f'decoded_{f}.png',cv2.cvtColor(im,cv2.COLOR_BGR2RGB))
        if 60<=f<=108 or 486<=f<=590 or 684<=f<=720:
            tiles[f]=cv2.resize(im,(282,159),interpolation=cv2.INTER_AREA)[:,:,::-1]
            if f in (60,62,64,66,68,96,97,98,99,100):crops[f]=im[859:1080,:778,::-1].copy()
            if 546<=f<=555:crops[f]=im[671:1080,:855,::-1].copy()
    cap.release()
    res=analyze(imgs,'decoded')
    for a,b in rows:
        order=range(a,b+1)
        sheet([tiles[f] for f in order],order,5 if a==60 else 6,dst/f'decoded_{a}_{b}.jpg')
    for first,seq in [('one',list(crops)[:10]),('three',list(crops)[10:])]:
        sheet([cv2.resize(crops[f],(545,round(545*crops[f].shape[0]/crops[f].shape[1])),interpolation=cv2.INTER_AREA) for f in seq],seq,2,dst/('decoded_'+first+'.jpg'))
    assert res['hose']['res']['0.5'][2]>=36 and res['flinch']['res']['0.5'][2]>=39
if __name__=='__main__':
    (test if '--proof' in sys.argv else final)()
