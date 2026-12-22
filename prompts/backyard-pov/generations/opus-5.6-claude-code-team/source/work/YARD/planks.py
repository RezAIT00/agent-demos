"""find plank boundaries in each scan: mean darkness/AO profile across the planks -> list of (start,end) in 0..1"""
import numpy as np, glob, sys
from PIL import Image
from scipy.ndimage import gaussian_filter1d as g
from scipy.signal import find_peaks
for k,ax in (("weathered_planks",0),("weathered_brown_planks",1),("old_planks_02",0),("brown_planks_03",0),("wood_planks_grey",0),("blue_painted_planks",1),("green_rough_planks",1)):
    a=np.asarray(Image.open(glob.glob(f"assets/ph/{k}/{k}_AO_2k.jpg")[0]).convert("L").resize((1024,1024)),float)
    d=np.asarray(Image.open(glob.glob(f"assets/ph/{k}/{k}_Displacement_2k.png")[0]).resize((1024,1024)),float); d=d if d.ndim==2 else d[...,0]
    p=a.mean(ax)/255; q=np.median(d,ax); q=(q-q.min())/(np.ptp(q)+1e-9); s=g(p,2)+g(q,2); s=(s-g(s,40,mode="wrap"))
    pk,pr=find_peaks(-np.r_[s,s[:60]],prominence=.12,distance=25); pk=sorted(set(int(x)%1024 for x in pk))
    print(k,"axis","x" if ax==0 else "y",len(pk),[round(x/1024,3) for x in pk])
