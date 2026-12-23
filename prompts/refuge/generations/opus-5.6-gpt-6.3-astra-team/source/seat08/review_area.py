from pathlib import Path
import cv2 as c, numpy as np
path=Path(__file__).resolve().parent/'tests'/'review'
for version in ('v1','v2'):
    a=np.load(path/(version+'_branch.npz'));tris=a['tris']
    data=[]
    for f,xy in enumerate(a['pts'],353):
        frame=np.zeros((540,960),'uint8')
        triangles=np.round(xy[tris]/2).astype('i')
        use=np.all(triangles.min(axis=1)<[960,540],axis=1)&np.all(triangles.max(axis=1)>=[0,0],axis=1)
        for tri in triangles[use]:
            c.fillConvexPoly(frame,tri,1)
        yy,xx=np.nonzero(frame)
        data.append((f,100*frame.mean(),100*frame[:345,:740].mean(),float(np.min(yy)/540) if len(yy) else 1))
    d=np.array(data)
    print(version,'peak frame / area, % / centre occl., % / top extent',d[np.argmax(d[:,1])])
    print('max centre',d[:,2].max(),'max coverage decrease % per frame',np.diff(d[:,1]).min(),'range',d[d[:,1]>0][[0,-1],0])
    print('area %',[(int(f),round(float(area),2)) for f,area,*_ in data if f%2])
