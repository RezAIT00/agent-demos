"""venv: quick line plot of strands (side/front/top) without the GPU: plot.py POSE out"""
import numpy as np, sys; from PIL import Image, ImageDraw
pose,out=sys.argv[1:3]; d=np.load(f'work/HAIR/mane_{pose}.npz'); co=d['co'][0][::14]; g=np.load(f'work/HAIR/guides_{pose}.npz')['F']; co=co@g[:3,:3].T+g[:3,3]
c=np.array([0,-.045,1.685])@g[:3,:3].T+g[:3,3]; S=620; W=Image.new('RGB',(S*3,S),(12,14,20))
fwd=g[:3,:3]@[0,-1,0]; fwd[2]=0; fwd/=np.linalg.norm(fwd); lat=np.cross([0,0,1],fwd)
import PIL.ImageChops as IC
for k,(a,b) in enumerate(((fwd,np.array([0,0,1.])),(lat,np.array([0,0,1.])),(fwd,lat))):
    im=np.zeros((S,S)); q=np.stack([(co-c)@a,(co-c)@b],-1); m=q.reshape(len(q),-1,2)
    t=np.linspace(0,1,8)[None,None,:,None]; p=(m[:,:-1,None]*(1-t)+m[:,1:,None]*t).reshape(-1,2); ix=(S/2+p[:,0]*S/1.25).astype(int); iy=(S/2-p[:,1]*S/1.25).astype(int); ok=(ix>=0)&(iy>=0)&(ix<S)&(iy<S); np.add.at(im,(iy[ok],ix[ok]),1)
    W.paste(Image.fromarray((255*(1-np.exp(-im/14))).astype('u1')),(k*S,0)); ImageDraw.Draw(W).ellipse((k*S+S/2-62,S/2-62,k*S+S/2+62,S/2+62),outline=(200,40,40))
W.save(f'stills/HAIR/{out}.png')
