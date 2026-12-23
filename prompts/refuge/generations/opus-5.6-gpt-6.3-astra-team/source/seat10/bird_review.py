"""Inspect the native B/C join and far-wing passage with no video encode."""
import sys,os,time
from pathlib import Path
sys.dont_write_bytecode=True
from composite import Data,frame_path,load_frame,save_rgb,cv2,np
from shimmer import sheet
from launch import valid
b=Data('wide')
c=Data('birds')
dst=c.d/'alignment'
dst.mkdir(exist_ok=True)
assert b.wipe[485:509]==c.wipe[485:509]
assert b.camera['frames'][485:509]==c.camera['frames'][485:509]
def get(kind,f):
    p=frame_path(kind,f)
    for attempt in range(1500):
        if valid(p,(1920,1080)):return load_frame(p)
        time.sleep(.45)
    raise TimeoutError('Missing '+str(p))
def crossing():
    shots=[];crops=[];frames=range(486,510)
    for f in frames:
        pic=b.composite(f,get('beauty',f),get('wire',f))
        x=round(1920*b.wipe[f-1])
        x0=max(0,min(x-120,1680))
        y0=430 if f<493 else 475 if f<500 else 509
        crops.append(pic[y0:y0+365,x0:x0+240])
        if f%2==1:shots.append(cv2.resize(pic,(420,236),interpolation=cv2.INTER_AREA))
    sheet(crops,frames,6,dst/'crossing.png')
    sheet(shots,range(487,510,2),4,dst/'crossing_views.jpg')
    print('Crossing f486–509 ready',flush=True)
def wing():
    for start,stop in [(511,522),(523,534),(535,545)]:
        imgs=[];frames=range(start,stop+1)
        for f in frames:
            w=get('wire',f)
            imgs.append(cv2.resize(w[335:930,292:1120],(414,298),interpolation=cv2.INTER_AREA))
        sheet(imgs,frames,4,dst/('wing_%d.jpg'%start))
        print('Wing',start,stop,flush=True)
    sheet([get('wire',f)[455:856,420:930] for f in (511,513,516,520,525,530,535,540,545)],
          (511,513,516,520,525,530,535,540,545),3,dst/'wing.png')
if __name__=='__main__':
    crossing()
    wing()
