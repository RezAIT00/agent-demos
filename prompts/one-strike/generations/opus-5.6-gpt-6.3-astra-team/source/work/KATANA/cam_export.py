"""work/KATANA/cam_S07.json (loc/target/roll keys) -> core/cams/S07.json in core/cam.py format, keeping CAM's t/dt/other fields"""
import json, os, sys, numpy as np
from scipy.spatial.transform import Rotation as Rn
K=json.load(open('work/KATANA/cam_S07.json'))['keys']; D=json.load(open('core/cams/S07.json')); F={e['n']:e for e in D['f']}
for k in K:
    e=F.get(k['f']); 
    if e is None: continue
    v=np.array(k['target'])-np.array(k['loc']); v/=np.linalg.norm(v); x=np.cross(v,[0,0,1]); x/=np.linalg.norm(x); y=np.cross(x,v); R=Rn.from_matrix(np.stack([x,y,-v],1))*Rn.from_euler('z',k['roll'],degrees=True); q=R.as_quat()
    e.update(loc=[round(a,6) for a in k['loc']],quat=[round(float(a),7) for a in (q[3],q[0],q[1],q[2])],lens=k['lens'],fstop=k['fstop'],focus=round(k['focus'],6))
if '--write' in sys.argv: t='core/cams/_S07_tmp.json'; json.dump(D,open(t,'w')); os.replace(t,'core/cams/S07.json'); print('written')
else: print('dry',D['f'][1],D['f'][84])
