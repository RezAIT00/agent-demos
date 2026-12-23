from PIL import Image; import numpy as np
from scipy.ndimage import map_coordinates
a=np.array(Image.open(r"{{FOLDER}}/seat02/tex/S2_hose_data.png"))[::-1].astype(float)/255; H,W=a.shape[:2]; out=[]
# screen-like view: hose side seen from the camera, rotated 52 deg
S=700; yy,xx=np.mgrid[0:S,0:S]; k=.17/S; X=(xx-S/2)*k; Z=-(yy-S/2)*k; c,s_=np.cos(np.radians(52.6)),np.sin(np.radians(52.6)); u=X*c-Z*s_; v=X*s_+Z*c; s=.205+u; th=np.degrees(np.arccos(np.clip(v/.03,-1,1))); ok=np.abs(v)<.03
px=(s-.10)/.32*W; py=(th+180)/360*H; smp=lambda i: map_coordinates(a[...,i],[py,px],order=1)
R,G,B=smp(0),smp(1),smp(2)
for f in (37,45,50,60,85):
    sp=min(1,max(0,(f-31.5)/58))**.55*.92+.10; w=np.clip((sp-G*1.5+.03)/.20,0,1); w=w*w*(3-2*w); g=.45*(1-.72*w); g=np.where(R>.5,.95,g); g=np.where(B>.93,0,g); out.append(np.where(ok,g,.1))
Image.fromarray((np.concatenate(out,1)*255).astype(np.uint8)).resize((1900,380)).save(r"{{FOLDER}}/seat02/tests/wetmask.png")
