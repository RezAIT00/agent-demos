import sys,os,subprocess
os.environ['OPENCV_IO_ENABLE_OPENEXR']='1'
import cv2,numpy as np,OpenEXR; sys.path.insert(0,'post'); import grade
tag,fr=sys.argv[1],[int(x) for x in sys.argv[2].split(',')]; I=[];O=[]; PY=sys.executable
for f in fr:
    F=OpenEXR.File(f'render/frames/S08/{f:04d}.exr',separate_channels=True); b=grade.read(f'tmp/TIP_{tag}_{f:04d}.exr')[0]; ch=F.channels()
    nm={c:[k for k in ch if k in (c,'Combined.'+c,'ViewLayer.Combined.'+c) or k.endswith('Combined.'+c)][0] for c in 'RGB'}
    for n,c in enumerate('RGB'): x=ch[nm[c]].pixels; x[0:558,902:1698]=b[0:558,902:1698,n].astype(x.dtype)
    I.append(f'tmp/TIPC_{tag}_{f:04d}.exr'); O.append(I[-1][:-3]+'png'); F.write(I[-1])
print(subprocess.run([PY,'post/grade.py','--shot','S08','--frames',','.join(map(str,fr)),'--in',*I,'--out',*O],capture_output=True,text=True).stderr[-400:])
c={1:(1670,300),2:(1590,280),3:(1492,260),4:(1395,190),5:(1290,150),6:(1175,150),7:(1060,150),8:(1160,150)}; rows=[]
for f,o in zip(fr,O):
    x,y=c[f]; y0=max(0,y-150); s=lambda p:cv2.resize(cv2.imread(p)[y0:y0+300,x-150:x+150],(600,600),interpolation=cv2.INTER_CUBIC); rows.append(np.vstack([s(f'render/graded/S08/{f:04d}.png'),s(o)]))
cv2.imwrite(f'stills/KATANA/tip_{tag}.png',np.hstack(rows))
