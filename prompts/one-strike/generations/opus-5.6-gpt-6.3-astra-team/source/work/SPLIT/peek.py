"""quick shaded look at the dumps: python peek.py simdir out.png [n columns]"""
import numpy as np, sys, json
from PIL import Image
d,out=sys.argv[1:3]; M=json.load(open(d+"/meta.json")); import glob
fs=sorted(glob.glob(d+"/phi_*")); k=int(sys.argv[3]) if len(sys.argv)>3 else 10; sel=[fs[i] for i in np.linspace(0,len(fs)-1,k).astype(int)]
sol=np.load(d+"/sol.npy")
def shade(v,s,ax,flip):
    v=np.moveaxis(v,ax,0); s=np.moveaxis(s,ax,0)
    if flip: v=v[::-1]; s=s[::-1]
    m=v>127; hit=m.any(0); dp=np.where(hit,m.argmax(0),0).astype(float); i,j=np.indices(dp.shape); c=v[dp.astype(int),i,j].astype(float); q=v[np.maximum(dp.astype(int)-1,0),i,j].astype(float)
    dp=dp-(c-127)/np.maximum(c-q,1); gy,gx=np.gradient(dp); n=1/np.sqrt(1+gx*gx+gy*gy); L=np.clip((n+ .6*gx*n-.5*gy*n)/1.3,0,1); im=np.where(hit,40+215*L*(.35+.65*n),12)
    sm=s.any(0); sd=s.argmax(0); im=np.where(sm&((~hit)|(sd<dp)),70,im); return im.astype(np.uint8)
rows=[]
for f in sel:
    v=np.load(f) if f.endswith("npy") else np.fromfile(f,np.uint8).reshape(sol.shape); a=shade(v,sol,1,False).T[::-1]; b=shade(v,sol,2,True).T[::-1]; rows.append(np.vstack([a,b]))
Image.fromarray(np.vstack([np.hstack(rows[:(k+1)//2]),np.hstack(rows[(k+1)//2:]+[rows[-1]*0]*(k%2))])).save(out)
